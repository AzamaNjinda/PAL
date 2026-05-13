from django.contrib import admin

from .models import Alert, Berth, BerthAllocation, Vessel, VesselVisit, VisitEvent


admin.site.register(Vessel)
admin.site.register(Berth)
admin.site.register(VesselVisit)
admin.site.register(BerthAllocation)
admin.site.register(VisitEvent)
admin.site.register(Alert)
