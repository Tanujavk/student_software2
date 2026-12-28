import sys
from pathlib import Path
from django.apps import AppConfig
from django.db import models
from django.contrib.auth.models import AbstractUser
class User(AbstractUser):
 role=models.CharField(max_length=12,choices=[("admin","Administrator"),("faculty","Faculty"),("student","Student")],default="student")
 full_name=models.CharField(max_length=160,blank=True)
 college=models.CharField(max_length=180,blank=True)
class Subject(models.Model):
 name=models.CharField(max_length=160,unique=True)
 department=models.CharField(max_length=120,blank=True)
 semester=models.CharField(max_length=40,blank=True)
 def __str__(self): return self.name
class Topic(models.Model):
 subject=models.ForeignKey(Subject,related_name="topics",on_delete=models.CASCADE)
 name=models.CharField(max_length=160)
 subtopic=models.CharField(max_length=200,blank=True)
class Material(models.Model):
 subject=models.CharField(max_length=160);topic=models.CharField(max_length=160);subtopic=models.CharField(max_length=200,blank=True)
 level=models.CharField(max_length=80,default="MCA");difficulty=models.CharField(max_length=30,default="Medium");language=models.CharField(max_length=40,default="English")
 content=models.TextField();approved=models.BooleanField(default=False);created_at=models.DateTimeField(auto_now_add=True)
class Question(models.Model):
 subject=models.CharField(max_length=160);topic=models.CharField(max_length=160);text=models.TextField()
 question_type=models.CharField(max_length=30,default="MCQ");options=models.JSONField(default=list,blank=True);answer=models.TextField(blank=True);explanation=models.TextField(blank=True)
 difficulty=models.CharField(max_length=30,default="Medium");approved=models.BooleanField(default=False);created_at=models.DateTimeField(auto_now_add=True)

class SmartLearningConfig(AppConfig):
 name = "app_models"
 label = "app_models"
 path = str(Path(__file__).resolve().parent)
 def import_models(self):
  self.models_module = sys.modules[__name__]
  self.models = self.models_module
