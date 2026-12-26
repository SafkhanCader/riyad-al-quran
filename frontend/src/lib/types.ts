export type AgeGroup = "primary" | "secondary" | "adults";
export type Audience = "brothers" | "sisters";
export type Format = "individual" | "group";
export type Mode = "online" | "in_person";
export type SlotMode = Mode | "both";
export type Subject = "quran" | "tajweed" | "hifz" | "islamic-studies" | "arabic" | "duas-salah";
export type Level = "beginner" | "improver" | "confident";

export interface User { id: number; name: string; email: string; phone: string; role: "member" | "admin" }
export interface Contact { email: string; phone: string; address: string; area: string; hours: string; announcement: string }
export interface Site { contact: Contact; booking: { notice_hours: number; cancel_hours: number } }
export interface Teacher { id: number; name: string; title: string; bio: string; photo_url: string; is_lead: boolean; active: boolean; sort: number }
export interface Course {
  id: number; slug: string; title: string; subject: Subject; age_group: AgeGroup; level: string; summary: string;
  description: string; outcomes: string[]; formats: Format[]; duration_minutes: number; published: boolean; sort: number;
}
export interface Slot {
  id: number; starts_at: string; ends_at: string; format: Format; mode: SlotMode; audience: Audience; capacity: number;
  booked_count: number; series_id: string | null; location: string;
  course: Pick<Course, "id" | "slug" | "title" | "subject" | "age_group">; teacher: { id: number; name: string };
}
export interface AdminSlot extends Slot { meeting_link: string; status: string; private: boolean; clash: string | null }
export interface Student { id: number; first_name: string; last_name: string; relation: "self" | "child"; age_group: AgeGroup; audience: Audience; level: Level; notes: string }
export type BookingStatus = "confirmed" | "attended" | "missed" | "cancelled";
export type Payment = "free" | "due" | "paid" | "waived";
export interface Booking {
  id: number; reference: string; attend_mode: Mode; status: BookingStatus; payment: Payment; note: string; cancelled_by: string;
  created_at: string; student: Student; slot: Slot; meeting_link: string; can_cancel: boolean;
}
export interface Owner { id: number; name: string; email: string; phone: string }
export interface AdminBooking extends Booking { admin_note: string; user: Owner }
export interface Offer { course_id: number; course_title: string; teacher_name: string; starts_at: string; ends_at: string; location: string }
export interface ClassRequest {
  id: number; reference: string; subject: Subject; format: Format; mode: Mode; preferred_days: string[]; preferred_times: string[];
  message: string; status: "new" | "offered" | "accepted" | "declined" | "withdrawn"; reply: string; offer: Offer | null; created_at: string; student: Student;
}
export interface AdminRequest extends ClassRequest { user: Owner }
export interface AdminStudent extends Student { user: Owner; created_at: string; bookings: number }
export interface Video { id: number; slug: string; title: string; description: string; subject: Subject; age_group: AgeGroup | "all"; source_url: string; thumbnail_url: string; published: boolean; published_at: string | null }
export interface PostBrief { id: number; slug: string; title: string; excerpt: string; cover_url: string; category: string; author: string; published: boolean; published_at: string | null }
export interface Post extends PostBrief { body: string }
export interface Message { id: number; name: string; email: string; phone: string; topic: string; message: string; status: "new" | "replied" | "closed"; replies: { message: string; sent_at: string }[]; created_at: string }

export type PrayerName = "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";
export interface PrayerDay { date: string; begins: Record<PrayerName, string>; starts_at: Record<PrayerName, string>; jamaat: Partial<Record<PrayerName, string>>; jumuah: string[] }
export interface PrayerToday { mosque_name: string; hijri_offset: number; today: PrayerDay; tomorrow: PrayerDay }
export interface PrayerMonth {
  mosque: { mosque_name: string; mosque_address: string; mosque_url: string; source_note: string; asr: "mithl_1" | "mithl_2"; hijri_offset: number; jamaat_checked_on: string };
  days: PrayerDay[];
}
export interface PrayerSettings {
  mosque_name: string; mosque_address: string; mosque_url: string; source_note: string; asr: "mithl_1" | "mithl_2"; hijri_offset: number;
  adjust: Record<PrayerName, number>; jamaat: Record<"fajr" | "dhuhr" | "asr" | "maghrib" | "isha", string>; jumuah: string[]; jamaat_checked_on: string;
}
export interface BookingSettings { notice_hours: number; cancel_hours: number; prayer_gap_minutes: number; jumuah_from: string; jumuah_to: string }
export interface AllSettings { contact: Contact; booking: BookingSettings; prayer: PrayerSettings }
export interface Overview {
  today: number; week: number; requests: number; messages: number; fees_due: number; missing_links: number; open_places: number;
  jamaat_out_of_date: boolean; email_ready: boolean; upcoming: AdminSlot[];
}
