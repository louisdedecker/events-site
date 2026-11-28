import { redirect } from "next/navigation";

// "/<locale>" → "/<locale>/events" (task 00011; task 00019 added the language): the website starts at the list.
// "/" itself never gets here: the proxy first sends it to "/<locale>" (browser language).
export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  redirect(`/${locale}/events`);
}
