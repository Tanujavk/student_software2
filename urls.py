from django.urls import path
from views import health,register,login,subjects,materials,generate,pdf,questions,make_questions
urlpatterns=[path("api/health/",health),path("api/auth/register/",register),path("api/auth/login/",login),path("api/subjects/",subjects),path("api/materials/",materials),path("api/materials/generate/",generate),path("api/materials/<int:pk>/pdf/",pdf),path("api/questions/",questions),path("api/questions/generate/",make_questions)]
