from django.contrib.auth import authenticate,get_user_model
from django.http import HttpResponse
from rest_framework.decorators import api_view
from rest_framework.response import Response
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer
from reportlab.lib.styles import getSampleStyleSheet
from io import BytesIO
from app_models import Subject,Material,Question
User=get_user_model()
def user_data(u): return {"id":u.id,"username":u.username,"name":u.full_name or u.username,"email":u.email,"role":u.role}
@api_view(["GET"])
def health(r): return Response({"status":"ok"})
@api_view(["POST"])
def register(r):
 d=r.data;name=str(d.get("username","")).strip();pw=str(d.get("password",""))
 if not name or len(pw)<8:return Response({"detail":"Username and password of at least 8 characters are required."},status=400)
 if User.objects.filter(username=name).exists():return Response({"detail":"Username already exists."},status=400)
 u=User.objects.create_user(username=name,password=pw,email=d.get("email",""),full_name=d.get("name",""))
 return Response({"user":user_data(u)},status=201)
@api_view(["POST"])
def login(r):
 u=authenticate(username=r.data.get("username",""),password=r.data.get("password",""))
 if not u:return Response({"detail":"Invalid username or password."},status=401)
 return Response({"user":user_data(u)})
@api_view(["GET","POST"])
def subjects(r):
 if r.method=="GET":return Response([{"id":s.id,"name":s.name,"department":s.department,"semester":s.semester,"topics":[]} for s in Subject.objects.all()])
 name=str(r.data.get("name","")).strip()
 if not name:return Response({"detail":"Subject name is required."},status=400)
 s,_=Subject.objects.get_or_create(name=name);return Response({"id":s.id,"name":s.name},status=201)
def content(d):
 t=d["topic"];s=d["subject"]
 return f'''INTRODUCTION\n{t} is an important concept in {s}. These notes provide a structured starting point for study.\n\nMEANING\nExplain the meaning of {t} using the terminology prescribed in the course syllabus.\n\nDEFINITION\nProvide a precise definition of {t}, including its purpose and scope. Faculty should verify the final definition against an approved textbook.\n\nFEATURES AND CHARACTERISTICS\n• Describe the central purpose and main components.\n• Explain the principles and relationship with other concepts.\n• Identify important properties and terminology.\n\nTYPES AND CLASSIFICATIONS\nDescribe the types of {t} taught in the syllabus and explain how they differ.\n\nADVANTAGES\n• Helps organize understanding of the subject.\n• Supports further study and practical application.\n\nDISADVANTAGES AND LIMITATIONS\n• Limitations depend on the assumptions and context.\n• Incorrect application may lead to incomplete results.\n\nAPPLICATIONS AND EXAMPLES\nAdd verified applications and examples relevant to {s}.\n\nIMPORTANT POINTS\n• Revise definitions and key terms.\n• Understand the main components.\n• Practice explaining the topic with examples.\n\nSUMMARY AND CONCLUSION\nThis is a structured study outline for {t}. Faculty review and subject-specific enrichment are required before publication.'''
@api_view(["GET"])
def materials(r):return Response(list(Material.objects.order_by("-created_at").values()[:100]))
@api_view(["POST"])
def generate(r):
 d=r.data
 if not all(str(d.get(k,"")).strip() for k in ("subject","topic","subtopic")):return Response({"detail":"Subject, topic and subtopic are required."},status=400)
 m=Material.objects.create(subject=d["subject"],topic=d["topic"],subtopic=d["subtopic"],level=d.get("level","MCA"),difficulty=d.get("difficulty","Medium"),language=d.get("language","English"),content=content(d))
 return Response({"id":m.id,"subject":m.subject,"topic":m.topic,"subtopic":m.subtopic,"content":m.content,"created_at":m.created_at},status=201)
@api_view(["GET"])
def pdf(r,pk):
 try:m=Material.objects.get(pk=pk)
 except Material.DoesNotExist:return Response({"detail":"Material not found."},status=404)
 b=BytesIO();doc=SimpleDocTemplate(b,pagesize=A4);st=getSampleStyleSheet();story=[Paragraph(m.subject,st["Title"]),Paragraph(m.topic,st["Heading1"]),Paragraph(m.subtopic,st["Heading2"]),Spacer(1,12)]
 for x in m.content.split("\n\n"):story.extend([Paragraph(x.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace("\n","<br/>"),st["BodyText"]),Spacer(1,8)])
 doc.build(story);res=HttpResponse(b.getvalue(),content_type="application/pdf");res["Content-Disposition"]=f'attachment; filename="study-{pk}.pdf"';return res
@api_view(["GET"])
def questions(r):return Response(list(Question.objects.order_by("-created_at").values()[:200]))
@api_view(["POST"])
def make_questions(r):
 d=r.data;t=d.get("topic","Topic");s=d.get("subject","Subject")
 rows=[("What is the best way to understand a new topic?",["Study its definition and examples","Skip its basics","Memorize unrelated facts","Avoid revision"],"Study its definition and examples"),("Why are examples useful?",["They connect theory to application","They replace all theory","They are always irrelevant","They remove the need to learn"],"They connect theory to application"),("What should happen before AI notes are published?",["Faculty review","Automatic publication","No verification","Delete the source"],"Faculty review"),("What is a useful revision method?",["Summarize key points","Ignore definitions","Avoid practice","Read unrelated material"],"Summarize key points"),("How should limitations be studied?",["Understand context and assumptions","Ignore them","Assume none exist","Replace them with guesses"],"Understand context and assumptions")]
 out=[]
 for text,opts,ans in rows:
  q=Question.objects.create(subject=s,topic=t,text=text,options=opts,answer=ans,explanation="Review the topic concepts and verify the answer against course material.",difficulty=d.get("difficulty","Medium"))
  out.append({"id":q.id,"subject":q.subject,"topic":q.topic,"text":q.text,"options":q.options,"answer":q.answer,"explanation":q.explanation,"difficulty":q.difficulty})
 return Response(out,status=201)
