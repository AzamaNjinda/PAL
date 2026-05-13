from django.db.models import Count
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Alert, Berth, BerthAllocation, Vessel, VesselVisit, VisitEvent
from .serializers import (
    AlertSerializer,
    BerthAllocationSerializer,
    BerthSerializer,
    VesselSerializer,
    VesselVisitSerializer,
    VisitEventSerializer,
)
from .services import planned_window_for_visit, recommend_berths


class VesselViewSet(viewsets.ModelViewSet):
    queryset = Vessel.objects.all()
    serializer_class = VesselSerializer
    permission_classes = [AllowAny]
    search_fields = ["name", "imo_number", "mmsi", "call_sign"]


class BerthViewSet(viewsets.ModelViewSet):
    queryset = Berth.objects.all()
    serializer_class = BerthSerializer
    permission_classes = [AllowAny]


class VesselVisitViewSet(viewsets.ModelViewSet):
    queryset = VesselVisit.objects.select_related("vessel", "assigned_berth").all()
    serializer_class = VesselVisitSerializer
    permission_classes = [AllowAny]

    @action(detail=True, methods=["post"])
    def recommend_berths(self, request, pk=None):
        visit = self.get_object()
        return Response(recommend_berths(visit))

    @action(detail=True, methods=["post"])
    def assign_berth(self, request, pk=None):
        visit = self.get_object()
        berth_id = request.data.get("berth")
        source = request.data.get("source", BerthAllocation.Source.MANUAL)
        override_reason = request.data.get("override_reason", "")
        planned_start, planned_end = planned_window_for_visit(visit)

        try:
            berth = Berth.objects.get(pk=berth_id)
        except Berth.DoesNotExist:
            return Response({"detail": "Berth not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = BerthAllocationSerializer(
            data={
                "visit": visit.id,
                "berth": berth.id,
                "planned_start": planned_start,
                "planned_end": planned_end,
                "source": source,
                "override_reason": override_reason,
            }
        )
        serializer.is_valid(raise_exception=True)
        allocation = serializer.save(created_by=request.user if request.user.is_authenticated else None)
        visit.assigned_berth = berth
        visit.status = VesselVisit.Status.WAITING if not visit.berth_start else VesselVisit.Status.BERTHED
        visit.save(update_fields=["assigned_berth", "status", "updated_at"])
        return Response(BerthAllocationSerializer(allocation).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def record_event(self, request, pk=None):
        visit = self.get_object()
        event_type = request.data.get("event_type")
        occurred_at = request.data.get("occurred_at") or timezone.now()
        notes = request.data.get("notes", "")

        event = VisitEvent.objects.create(
            visit=visit,
            event_type=event_type,
            occurred_at=occurred_at,
            notes=notes,
            recorded_by=request.user if request.user.is_authenticated else None,
        )

        if event_type == VisitEvent.EventType.ARRIVAL:
            visit.actual_arrival = event.occurred_at
            visit.status = VesselVisit.Status.APPROACHING
        elif event_type == VisitEvent.EventType.BERTH_START:
            visit.berth_start = event.occurred_at
            visit.status = VesselVisit.Status.BERTHED
            if visit.assigned_berth:
                visit.assigned_berth.status = Berth.Status.OCCUPIED
                visit.assigned_berth.save(update_fields=["status", "updated_at"])
        elif event_type == VisitEvent.EventType.BERTH_END:
            visit.berth_end = event.occurred_at
            visit.status = VesselVisit.Status.WAITING
            if visit.assigned_berth:
                visit.assigned_berth.status = Berth.Status.AVAILABLE
                visit.assigned_berth.save(update_fields=["status", "updated_at"])
        elif event_type == VisitEvent.EventType.DEPARTURE:
            visit.departure_time = event.occurred_at
            visit.status = VesselVisit.Status.DEPARTED

        visit.save()
        return Response(VisitEventSerializer(event).data, status=status.HTTP_201_CREATED)


class BerthAllocationViewSet(viewsets.ModelViewSet):
    queryset = BerthAllocation.objects.select_related("visit", "berth", "visit__vessel").all()
    serializer_class = BerthAllocationSerializer
    permission_classes = [AllowAny]


class VisitEventViewSet(viewsets.ModelViewSet):
    queryset = VisitEvent.objects.select_related("visit").all()
    serializer_class = VisitEventSerializer
    permission_classes = [AllowAny]


class AlertViewSet(viewsets.ModelViewSet):
    queryset = Alert.objects.select_related("visit", "visit__vessel").all()
    serializer_class = AlertSerializer
    permission_classes = [AllowAny]

    @action(detail=True, methods=["post"])
    def acknowledge(self, request, pk=None):
        alert = self.get_object()
        alert.acknowledged_at = timezone.now()
        alert.acknowledged_by = request.user if request.user.is_authenticated else None
        alert.save(update_fields=["acknowledged_at", "acknowledged_by", "updated_at"])
        return Response(AlertSerializer(alert).data)


class DashboardViewSet(viewsets.ViewSet):
    permission_classes = [AllowAny]

    def list(self, request):
        visits = VesselVisit.objects.all()
        berths = Berth.objects.all()
        return Response(
            {
                "counts": {
                    "vessels": Vessel.objects.count(),
                    "berths": berths.count(),
                    "expected": visits.filter(status=VesselVisit.Status.EXPECTED).count(),
                    "approaching": visits.filter(status=VesselVisit.Status.APPROACHING).count(),
                    "waiting": visits.filter(status=VesselVisit.Status.WAITING).count(),
                    "berthed": visits.filter(status=VesselVisit.Status.BERTHED).count(),
                    "departed": visits.filter(status=VesselVisit.Status.DEPARTED).count(),
                    "unidentified": visits.filter(status=VesselVisit.Status.UNIDENTIFIED).count(),
                    "open_alerts": Alert.objects.filter(acknowledged_at__isnull=True).count(),
                },
                "berth_status": berths.values("status").annotate(count=Count("id")).order_by("status"),
                "recent_visits": VesselVisitSerializer(
                    visits.select_related("vessel", "assigned_berth")[:8],
                    many=True,
                ).data,
            }
        )


class ReportViewSet(viewsets.ViewSet):
    permission_classes = [AllowAny]

    def list(self, request):
        visits = VesselVisit.objects.select_related("assigned_berth")
        completed = [visit for visit in visits if visit.harbour_stay_minutes is not None]
        avg_stay = None
        if completed:
            avg_stay = round(sum(visit.harbour_stay_minutes for visit in completed) / len(completed), 2)

        utilization = []
        for berth in Berth.objects.all():
            allocations = BerthAllocation.objects.filter(berth=berth)
            occupied_minutes = 0
            for allocation in allocations:
                end = allocation.actual_end or allocation.planned_end
                start = allocation.actual_start or allocation.planned_start
                if start and end:
                    occupied_minutes += max(0, int((end - start).total_seconds() // 60))
            utilization.append(
                {
                    "berth_code": berth.code,
                    "allocations": allocations.count(),
                    "occupied_minutes": occupied_minutes,
                }
            )

        return Response(
            {
                "total_visits": visits.count(),
                "departed_visits": visits.filter(status=VesselVisit.Status.DEPARTED).count(),
                "average_harbour_stay_minutes": avg_stay,
                "berth_utilization": utilization,
                "overstays": VesselVisitSerializer(
                    [visit for visit in completed if visit.harbour_stay_minutes and visit.harbour_stay_minutes > 48 * 60],
                    many=True,
                ).data,
            }
        )
