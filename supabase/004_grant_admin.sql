insert into public.hotel_admins (user_id)
values ('f75eef5c-09d7-410f-97eb-b32faac683d4'::uuid)
on conflict (user_id) do nothing;
