from django.utils import timezone
from rest_framework import serializers

from .models import Alert, Berth, BerthAllocation, Vessel, VesselVisit, VisitEvent


class VesselSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vessel
        fields = "__all__"


class BerthSerializer(serializers.ModelSerializer):
    class Meta:
        model = Berth
        fields = "__all__"


class VesselVisitSerializer(serializers.ModelSerializer):
    vessel_name = serializers.CharField(source="display_name", read_only=True)
    assigned_berth_code = serializers.CharField(source="assigned_berth.code", read_only=True)
    harbour_stay_minutes = serializers.IntegerField(read_only=True)
    berth_stay_minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = VesselVisit
        fields = "__all__"
        read_only_fields = ["reference"]


class BerthAllocationSerializer(serializers.ModelSerializer):
    berth_code = serializers.CharField(source="berth.code", read_only=True)
    visit_reference = serializers.CharField(source="visit.reference", read_only=True)
    vessel_name = serializers.CharField(source="visit.display_name", read_only=True)

    class Meta:
        model = BerthAllocation
        fields = "__all__"
        read_only_fields = ["created_by"]

    def validate(self, attrs):
        berth = attrs.get("berth", getattr(self.instance, "berth", None))
        visit = attrs.get("visit", getattr(self.instance, "visit", None))
        planned_start = attrs.get("planned_start", getattr(self.instance, "planned_start", None))
        planned_end = attrs.get("planned_end", getattr(self.instance, "planned_end", None))
        source = attrs.get("source", getattr(self.instance, "source", BerthAllocation.Source.RECOMMENDED))
        override_reason = attrs.get("override_reason", getattr(self.instance, "override_reason", ""))

        if planned_start and planned_end and planned_end <= planned_start:
            raise serializers.ValidationError({"planned_end": "Planned end must be after planned start."})

        if source == BerthAllocation.Source.OVERRIDE and not override_reason.strip():
            raise serializers.ValidationError({"override_reason": "Override allocations require a reason."})

        if berth and visit and planned_start:
            end = planned_end or planned_start + timezone.timedelta(hours=24)
            qs = BerthAllocation.objects.filter(berth=berth)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            overlap = qs.filter(planned_start__lt=end).filter(
                planned_end__isnull=True
            ) | qs.filter(planned_start__lt=end, planned_end__gt=planned_start)
            if overlap.exists() and source != BerthAllocation.Source.OVERRIDE:
                raise serializers.ValidationError("Berth allocation overlaps an existing booking.")

        return attrs


class VisitEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = VisitEvent
        fields = "__all__"
        read_only_fields = ["recorded_by"]


class AlertSerializer(serializers.ModelSerializer):
    visit_reference = serializers.CharField(source="visit.reference", read_only=True)
    vessel_name = serializers.CharField(source="visit.display_name", read_only=True)
    is_acknowledged = serializers.BooleanField(read_only=True)

    class Meta:
        model = Alert
        fields = "__all__"
        read_only_fields = ["acknowledged_at", "acknowledged_by"]
