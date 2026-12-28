create table public.profiles(id uuid primary key references auth.users on delete cascade,name text not null default '',role text not null default 'student' check(role in('student','faculty','admin')));
create table public.topics(id bigint generated always as identity primary key,owner uuid not null default auth.uid() references public.profiles on delete cascade,subject text not null,title text not null,subtopic text not null default '',body text not null,video_url text default '',published boolean not null default false,created_at timestamptz default now());
create table public.questions(id bigint generated always as identity primary key,topic_id bigint not null references public.topics on delete cascade,prompt text not null,options jsonb not null,answer int not null,explanation text not null default '');
create table public.attempts(id bigint generated always as identity primary key,user_id uuid not null references public.profiles on delete cascade,topic_id bigint not null references public.topics on delete cascade,score int not null,total int not null,created_at timestamptz default now());

create function public.my_role() returns text language sql stable security definer set search_path=public as $$select role from profiles where id=auth.uid()$$;
create function public.owns(t bigint) returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from topics where id=t and (my_role()='admin' or (my_role()='faculty' and owner=auth.uid())))$$;
create function public.new_user() returns trigger language plpgsql security definer set search_path=public as $$begin insert into profiles(id,name) values(new.id,coalesce(new.raw_user_meta_data->>'name',''));return new;end$$;
create trigger on_signup after insert on auth.users for each row execute function public.new_user();
insert into public.profiles(id,name) select id,coalesce(raw_user_meta_data->>'name','') from auth.users;

alter table public.profiles enable row level security;
alter table public.topics enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
create policy p_read on public.profiles for select to authenticated using(id=auth.uid() or my_role() in('faculty','admin'));
create policy t_read on public.topics for select to authenticated using(published or owner=auth.uid() or my_role()='admin');
create policy t_add on public.topics for insert to authenticated with check(my_role() in('faculty','admin') and owner=auth.uid());
create policy t_edit on public.topics for update to authenticated using(owns(id)) with check(my_role()='admin' or (my_role()='faculty' and owner=auth.uid()));
create policy t_del on public.topics for delete to authenticated using(owns(id));
create policy q_all on public.questions for all to authenticated using(owns(topic_id)) with check(owns(topic_id));
create policy a_read on public.attempts for select to authenticated using(user_id=auth.uid() or owns(topic_id));
grant select on public.profiles,public.attempts to authenticated;
grant select,insert,update,delete on public.topics,public.questions to authenticated;

create function public.get_quiz(t bigint) returns table(id bigint,prompt text,options jsonb) language sql stable security definer set search_path=public as $$
select q.id,q.prompt,q.options from questions q join topics p on p.id=q.topic_id where p.id=t and auth.uid() is not null and (p.published or owns(t)) order by q.id$$;
create function public.submit_quiz(t bigint,a jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare s int; n int; r jsonb;
begin
 if auth.uid() is null or not exists(select 1 from topics where id=t and (published or owns(t))) then raise exception 'Not allowed'; end if;
 select count(*) filter(where a->>(id::text)=answer::text),count(*),jsonb_agg(jsonb_build_object('prompt',prompt,'correct',options->>answer,'explanation',explanation) order by id)
 into s,n,r from questions where topic_id=t;
 if n=0 then raise exception 'No questions'; end if;
 insert into attempts(user_id,topic_id,score,total) values(auth.uid(),t,s,n);
 return jsonb_build_object('score',s,'total',n,'review',r);
end$$;
revoke execute on function public.get_quiz(bigint),public.submit_quiz(bigint,jsonb) from public,anon;
grant execute on function public.get_quiz(bigint),public.submit_quiz(bigint,jsonb) to authenticated;
