from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AlertViewSet,
    BerthAllocationViewSet,
    BerthViewSet,
    DashboardViewSet,
    ReportViewSet,
    VesselViewSet,
    VesselVisitViewSet,
    VisitEventViewSet,
)


router = DefaultRouter()
router.register("vessels", VesselViewSet)
router.register("berths", BerthViewSet)
router.register("visits", VesselVisitViewSet)
router.register("allocations", BerthAllocationViewSet)
router.register("events", VisitEventViewSet)
router.register("alerts", AlertViewSet)
router.register("dashboard", DashboardViewSet, basename="dashboard")
router.register("reports", ReportViewSet, basename="reports")

urlpatterns = [
    path("", include(router.urls)),
]
