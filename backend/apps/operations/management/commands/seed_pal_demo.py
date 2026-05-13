from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.operations.models import Alert, Berth, BerthAllocation, Vessel, VesselVisit, VisitEvent


class Command(BaseCommand):
    help = "Seed PAL demo data for local development."

    def handle(self, *args, **options):
        berths = [
            {
                "code": "B1",
                "name": "Main Cargo Berth",
                "length_m": 210,
                "max_draught_m": 11.5,
                "cargo_classes": "general,container",
            },
            {
                "code": "B2",
                "name": "Tanker Berth",
                "length_m": 180,
                "max_draught_m": 12.0,
                "cargo_classes": "fuel,bulk",
            },
            {
                "code": "B3",
                "name": "Service Berth",
                "length_m": 90,
                "max_draught_m": 6.0,
                "cargo_classes": "service,general",
            },
        ]

        for data in berths:
            Berth.objects.update_or_create(code=data["code"], defaults=data)

        vessel, _ = Vessel.objects.update_or_create(
            imo_number="IMO9345678",
            defaults={
                "name": "PAL Trader",
                "mmsi": "613456789",
                "call_sign": "PAL9",
                "vessel_type": Vessel.VesselType.CARGO,
                "loa_m": 145,
                "beam_m": 24,
                "draught_m": 8.2,
                "flag": "Cameroon",
                "agent": "Limbe Shipping Agency",
            },
        )
        tanker, _ = Vessel.objects.update_or_create(
            imo_number="IMO9876543",
            defaults={
                "name": "Gulf Energy",
                "mmsi": "613987654",
                "vessel_type": Vessel.VesselType.TANKER,
                "loa_m": 170,
                "beam_m": 28,
                "draught_m": 10.4,
                "flag": "Cameroon",
                "agent": "Atlantic Marine Services",
            },
        )

        now = timezone.now()
        visit, _ = VesselVisit.objects.update_or_create(
            reference="PAL-DEMO-001",
            defaults={
                "vessel": vessel,
                "eta": now + timedelta(hours=4),
                "cargo_class": "general",
                "priority": VesselVisit.Priority.NORMAL,
                "status": VesselVisit.Status.EXPECTED,
                "notes": "Expected general cargo arrival.",
            },
        )
        berthed_visit, _ = VesselVisit.objects.update_or_create(
            reference="PAL-DEMO-002",
            defaults={
                "vessel": tanker,
                "eta": now - timedelta(hours=10),
                "actual_arrival": now - timedelta(hours=8),
                "berth_start": now - timedelta(hours=6),
                "cargo_class": "fuel",
                "priority": VesselVisit.Priority.HIGH,
                "assigned_berth": Berth.objects.get(code="B2"),
                "status": VesselVisit.Status.BERTHED,
                "notes": "Fuel discharge in progress.",
            },
        )
        Berth.objects.filter(code="B2").update(status=Berth.Status.OCCUPIED)
        BerthAllocation.objects.update_or_create(
            visit=berthed_visit,
            berth=Berth.objects.get(code="B2"),
            defaults={
                "planned_start": now - timedelta(hours=6),
                "planned_end": now + timedelta(hours=18),
                "actual_start": now - timedelta(hours=6),
                "source": BerthAllocation.Source.MANUAL,
            },
        )
        VisitEvent.objects.get_or_create(
            visit=berthed_visit,
            event_type=VisitEvent.EventType.ARRIVAL,
            occurred_at=berthed_visit.actual_arrival,
            defaults={"notes": "Manual arrival confirmation."},
        )
        Alert.objects.get_or_create(
            visit=visit,
            alert_type="expected_arrival",
            defaults={"severity": Alert.Severity.INFO, "message": "PAL Trader ETA is within the next 4 hours."},
        )

        self.stdout.write(self.style.SUCCESS("PAL demo data seeded."))
