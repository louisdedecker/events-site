import { redirect } from "next/navigation";

// "/" → "/events" (task 00011): the website starts at the events list.
export default function Home() {
  redirect("/events");
}
