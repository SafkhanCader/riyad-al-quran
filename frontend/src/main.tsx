import "@fontsource-variable/el-messiri/wght.css";
import "@fontsource-variable/instrument-sans/wght.css";
import "@fontsource/amiri-quran/arabic-400.css";
import "./index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Component, lazy, StrictMode, Suspense } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PublicLayout, ScrollTop } from "./components/Layout";
import { Button, Empty, Loading, ToastProvider } from "./components/ui";
import { ApiError } from "./lib/api";
import { AccountLayout, Bookings, Details, Requests, Students } from "./pages/account/Account";
import { Forgot, Login, Register, Reset } from "./pages/public/Auth";
import { BookPage, RequestPage } from "./pages/public/Book";
import { AgePage, AllClasses, CoursePage, Timetable } from "./pages/public/Classes";
import Home from "./pages/public/Home";
import { About, ContactPage, NotFound, Privacy, Questions, Safeguarding, Terms } from "./pages/public/Info";
import PrayerTimes from "./pages/public/PrayerTimes";

const media = <K extends keyof typeof import("./pages/public/Media")>(key: K) => lazy(() => import("./pages/public/Media").then((m) => ({ default: m[key] as () => ReactNode })));
const Blog = media("Blog"), PostPage = media("PostPage"), VideoPage = media("VideoPage"), Videos = media("Videos");
// The admin panel is only downloaded by people who open it.
const admin = <K extends keyof typeof import("./pages/admin/Admin")>(key: K) => lazy(() => import("./pages/admin/Admin").then((m) => ({ default: m[key] as () => ReactNode })));
const content = <K extends keyof typeof import("./pages/admin/Content")>(key: K) => lazy(() => import("./pages/admin/Content").then((m) => ({ default: m[key] as () => ReactNode })));
const setting = <K extends keyof typeof import("./pages/admin/Settings")>(key: K) => lazy(() => import("./pages/admin/Settings").then((m) => ({ default: m[key] as () => ReactNode })));
const AdminLayout = admin("AdminLayout"), Overview = admin("Overview"), AdminBookings = admin("AdminBookings"), AdminStudents = admin("AdminStudents"), AdminRequests = admin("AdminRequests"), AdminMessages = admin("AdminMessages");
const AdminCourses = content("AdminCourses"), AdminTeachers = content("AdminTeachers"), AdminVideos = content("AdminVideos"), AdminPosts = content("AdminPosts");
const AdminSettings = setting("AdminSettings"), AdminPrayer = setting("AdminPrayer");
const AdminTimetable = lazy(() => import("./pages/admin/Timetable").then((m) => ({ default: m.AdminTimetable })));

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 20_000, retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500) } },
});

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <div className="shell py-24"><Empty title="This page stopped working" action={<Button onClick={() => location.reload()}>Reload the page</Button>}>Your bookings are safe. Reloading usually fixes it.</Empty></div> : this.props.children;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boundary>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <BrowserRouter>
            <ScrollTop />
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route index element={<Home />} />
                  <Route path="about" element={<About />} />
                  <Route path="classes" element={<AllClasses />} />
                  <Route path="classes/:age" element={<AgePage />} />
                  <Route path="class/:slug" element={<CoursePage />} />
                  <Route path="timetable" element={<Timetable />} />
                  <Route path="book/:id" element={<BookPage />} />
                  <Route path="request" element={<RequestPage />} />
                  <Route path="prayer-times" element={<PrayerTimes />} />
                  <Route path="videos" element={<Videos />} />
                  <Route path="videos/:slug" element={<VideoPage />} />
                  <Route path="blog" element={<Blog />} />
                  <Route path="blog/:slug" element={<PostPage />} />
                  <Route path="contact" element={<ContactPage />} />
                  <Route path="questions" element={<Questions />} />
                  <Route path="safeguarding" element={<Safeguarding />} />
                  <Route path="privacy" element={<Privacy />} />
                  <Route path="terms" element={<Terms />} />
                  <Route path="login" element={<Login />} />
                  <Route path="register" element={<Register />} />
                  <Route path="forgot-password" element={<Forgot />} />
                  <Route path="reset-password" element={<Reset />} />
                  <Route path="account" element={<AccountLayout />}>
                    <Route index element={<Navigate to="bookings" replace />} />
                    <Route path="bookings" element={<Bookings />} />
                    <Route path="requests" element={<Requests />} />
                    <Route path="students" element={<Students />} />
                    <Route path="details" element={<Details />} />
                  </Route>
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="admin" element={<AdminLayout />}>
                  <Route index element={<Overview />} />
                  <Route path="timetable" element={<AdminTimetable />} />
                  <Route path="bookings" element={<AdminBookings />} />
                  <Route path="requests" element={<AdminRequests />} />
                  <Route path="students" element={<AdminStudents />} />
                  <Route path="messages" element={<AdminMessages />} />
                  <Route path="classes" element={<AdminCourses />} />
                  <Route path="teachers" element={<AdminTeachers />} />
                  <Route path="videos" element={<AdminVideos />} />
                  <Route path="articles" element={<AdminPosts />} />
                  <Route path="prayer" element={<AdminPrayer />} />
                  <Route path="settings" element={<AdminSettings />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </Boundary>
  </StrictMode>,
);
