from django.conf import settings
from django.db import models
from django.utils import timezone


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Vessel(TimeStampedModel):
    class VesselType(models.TextChoices):
        CARGO = "cargo", "Cargo"
        TANKER = "tanker", "Tanker"
        PASSENGER = "passenger", "Passenger"
        FISHING = "fishing", "Fishing"
        SERVICE = "service", "Service"
        UNKNOWN = "unknown", "Unknown"

    name = models.CharField(max_length=160)
    imo_number = models.CharField(max_length=20, blank=True)
    mmsi = models.CharField(max_length=20, blank=True)
    call_sign = models.CharField(max_length=30, blank=True)
    vessel_type = models.CharField(max_length=30, choices=VesselType.choices, default=VesselType.UNKNOWN)
    loa_m = models.DecimalField("Length overall (m)", max_digits=8, decimal_places=2, null=True, blank=True)
    beam_m = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    draught_m = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    flag = models.CharField(max_length=80, blank=True)
    owner = models.CharField(max_length=160, blank=True)
    agent = models.CharField(max_length=160, blank=True)
    operating_notes = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Berth(TimeStampedModel):
    class Status(models.TextChoices):
        AVAILABLE = "available", "Available"
        OCCUPIED = "occupied", "Occupied"
        MAINTENANCE = "maintenance", "Maintenance"
        CLOSED = "closed", "Closed"

    code = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=120)
    length_m = models.DecimalField(max_digits=8, decimal_places=2)
    max_draught_m = models.DecimalField(max_digits=8, decimal_places=2)
    cargo_classes = models.CharField(
        max_length=240,
        blank=True,
        help_text="Comma-separated cargo classes this berth can handle.",
    )
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.AVAILABLE)
    available_from = models.DateTimeField(null=True, blank=True)
    available_to = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.code

    def supports_cargo(self, cargo_class):
        if not cargo_class or not self.cargo_classes.strip():
            return True
        allowed = {item.strip().lower() for item in self.cargo_classes.split(",") if item.strip()}
        return cargo_class.lower() in allowed


class VesselVisit(TimeStampedModel):
    class Status(models.TextChoices):
        EXPECTED = "expected", "Expected"
        APPROACHING = "approaching", "Approaching"
        WAITING = "waiting", "Waiting"
        BERTHED = "berthed", "Berthed"
        DEPARTED = "departed", "Departed"
        CLOSED = "closed", "Closed"
        UNIDENTIFIED = "unidentified", "Unidentified"

    class Priority(models.IntegerChoices):
        LOW = 1, "Low"
        NORMAL = 2, "Normal"
        HIGH = 3, "High"
        URGENT = 4, "Urgent"

    reference = models.CharField(max_length=40, unique=True, blank=True)
    vessel = models.ForeignKey(Vessel, on_delete=models.PROTECT, related_name="visits", null=True, blank=True)
    unidentified_name = models.CharField(max_length=160, blank=True)
    eta = models.DateTimeField(null=True, blank=True)
    actual_arrival = models.DateTimeField(null=True, blank=True)
    berth_start = models.DateTimeField(null=True, blank=True)
    berth_end = models.DateTimeField(null=True, blank=True)
    departure_time = models.DateTimeField(null=True, blank=True)
    cargo_class = models.CharField(max_length=80, blank=True)
    priority = models.PositiveSmallIntegerField(choices=Priority.choices, default=Priority.NORMAL)
    assigned_berth = models.ForeignKey(Berth, on_delete=models.SET_NULL, related_name="visits", null=True, blank=True)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.EXPECTED)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-eta", "-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference:
            date_part = timezone.now().strftime("%Y%m%d")
            count = VesselVisit.objects.filter(reference__startswith=f"PAL-{date_part}").count() + 1
            self.reference = f"PAL-{date_part}-{count:04d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return self.reference

    @property
    def display_name(self):
        if self.vessel:
            return self.vessel.name
        return self.unidentified_name or "Unidentified Vessel"

    @property
    def harbour_stay_minutes(self):
        if not self.actual_arrival:
            return None
        end = self.departure_time or timezone.now()
        return max(0, int((end - self.actual_arrival).total_seconds() // 60))

    @property
    def berth_stay_minutes(self):
        if not self.berth_start:
            return None
        end = self.berth_end or self.departure_time or timezone.now()
        return max(0, int((end - self.berth_start).total_seconds() // 60))


class BerthAllocation(TimeStampedModel):
    class Source(models.TextChoices):
        RECOMMENDED = "recommended", "Recommended"
        MANUAL = "manual", "Manual"
        OVERRIDE = "override", "Override"

    visit = models.ForeignKey(VesselVisit, on_delete=models.CASCADE, related_name="allocations")
    berth = models.ForeignKey(Berth, on_delete=models.PROTECT, related_name="allocations")
    planned_start = models.DateTimeField()
    planned_end = models.DateTimeField(null=True, blank=True)
    actual_start = models.DateTimeField(null=True, blank=True)
    actual_end = models.DateTimeField(null=True, blank=True)
    source = models.CharField(max_length=30, choices=Source.choices, default=Source.RECOMMENDED)
    override_reason = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="berth_allocations",
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-planned_start"]

    def __str__(self):
        return f"{self.visit.reference} -> {self.berth.code}"


class VisitEvent(TimeStampedModel):
    class EventType(models.TextChoices):
        ARRIVAL = "arrival", "Arrival"
        PILOT_BOARDING = "pilot_boarding", "Pilot boarding"
        BERTH_START = "berth_start", "Berth start"
        BERTH_END = "berth_end", "Berth end"
        DEPARTURE = "departure", "Departure"
        MANUAL_NOTE = "manual_note", "Manual note"

    visit = models.ForeignKey(VesselVisit, on_delete=models.CASCADE, related_name="events")
    event_type = models.CharField(max_length=40, choices=EventType.choices)
    occurred_at = models.DateTimeField(default=timezone.now)
    notes = models.TextField(blank=True)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        ordering = ["-occurred_at"]


class Alert(TimeStampedModel):
    class Severity(models.TextChoices):
        INFO = "info", "Info"
        WARNING = "warning", "Warning"
        CRITICAL = "critical", "Critical"

    visit = models.ForeignKey(VesselVisit, on_delete=models.CASCADE, related_name="alerts", null=True, blank=True)
    alert_type = models.CharField(max_length=80)
    severity = models.CharField(max_length=20, choices=Severity.choices, default=Severity.INFO)
    message = models.TextField()
    acknowledged_at = models.DateTimeField(null=True, blank=True)
    acknowledged_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        ordering = ["acknowledged_at", "-created_at"]

    @property
    def is_acknowledged(self):
        return self.acknowledged_at is not None
