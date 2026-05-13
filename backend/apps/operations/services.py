from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from .models import Berth, BerthAllocation, VesselVisit


DEFAULT_OCCUPANCY_HOURS = 24


def planned_window_for_visit(visit):
    start = visit.eta or visit.actual_arrival or timezone.now()
    end = start + timedelta(hours=DEFAULT_OCCUPANCY_HOURS)
    return start, end


def berth_has_overlap(berth, start, end, exclude_visit=None):
    query = BerthAllocation.objects.filter(berth=berth)
    if exclude_visit:
        query = query.exclude(visit=exclude_visit)

    return query.filter(
        Q(planned_end__isnull=True, planned_start__lt=end)
        | Q(planned_end__isnull=False, planned_start__lt=end, planned_end__gt=start)
    ).exists()


def explain_berth_rejection(berth, visit, start, end):
    reasons = []

    if berth.status != Berth.Status.AVAILABLE:
        reasons.append(f"Berth status is {berth.get_status_display()}.")

    if visit.vessel and visit.vessel.loa_m and berth.length_m < visit.vessel.loa_m:
        reasons.append("Vessel length exceeds berth length.")

    if visit.vessel and visit.vessel.draught_m and berth.max_draught_m < visit.vessel.draught_m:
        reasons.append("Vessel draught exceeds berth depth.")

    if visit.cargo_class and not berth.supports_cargo(visit.cargo_class):
        reasons.append("Cargo class is not compatible with berth.")

    if berth.available_from and start < berth.available_from:
        reasons.append("Berth is not available by planned start.")

    if berth.available_to and end > berth.available_to:
        reasons.append("Planned window exceeds berth availability.")

    if berth_has_overlap(berth, start, end, exclude_visit=visit):
        reasons.append("Berth has an overlapping allocation.")

    return reasons


def score_berth(berth, visit, start):
    score = 100
    reasons = ["Compatible with hard constraints."]

    if visit.vessel and visit.vessel.loa_m and berth.length_m:
        spare_length = float(berth.length_m - visit.vessel.loa_m)
        if spare_length >= 0:
            score += min(20, int(spare_length // 10))

    if visit.vessel and visit.vessel.draught_m and berth.max_draught_m:
        spare_depth = float(berth.max_draught_m - visit.vessel.draught_m)
        if spare_depth >= 0:
            score += min(15, int(spare_depth * 3))

    score += int(visit.priority) * 5

    if berth.available_from and berth.available_from > start:
        waiting_minutes = int((berth.available_from - start).total_seconds() // 60)
        score -= min(30, waiting_minutes // 60)
        reasons.append("Berth is feasible after its availability window opens.")
    else:
        reasons.append("Berth can receive the vessel at the planned time.")

    return score, reasons


def recommend_berths(visit):
    start, end = planned_window_for_visit(visit)
    feasible = []
    rejected = []

    for berth in Berth.objects.all():
        rejection_reasons = explain_berth_rejection(berth, visit, start, end)
        if rejection_reasons:
            rejected.append(
                {
                    "berth_id": berth.id,
                    "berth_code": berth.code,
                    "reasons": rejection_reasons,
                }
            )
            continue

        score, reasons = score_berth(berth, visit, start)
        feasible.append(
            {
                "berth_id": berth.id,
                "berth_code": berth.code,
                "berth_name": berth.name,
                "planned_start": start,
                "planned_end": end,
                "score": score,
                "reasons": reasons,
            }
        )

    feasible.sort(key=lambda item: item["score"], reverse=True)
    return {"recommended": feasible[:3], "rejected": rejected}
