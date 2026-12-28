from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from app_models import User, Subject, Topic, Material, Question
admin.site.register(User, UserAdmin)
admin.site.register([Subject, Topic, Material, Question])
