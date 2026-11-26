alter table public.match_attendance drop constraint if exists match_attendance_status_check;
alter table public.match_attendance add constraint match_attendance_status_check check(status in('PENDING','CONFIRMED','DECLINED','INJURED'));
