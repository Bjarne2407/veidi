import type { Metadata } from "next";

import { SaveProgressWithAuth } from "@/components/save-progress/save-progress-with-auth";

interface SavePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function isLogin({ searchParams }: SavePageProps) {
  return (await searchParams).mode === "login";
}

export async function generateMetadata(props: SavePageProps): Promise<Metadata> {
  return { title: (await isLogin(props)) ? "Log in" : "Save your progress" };
}

// The phrase count comes with replay (plan 14); until then the sub-line has none.
export default async function SavePage(props: SavePageProps) {
  return <SaveProgressWithAuth login={await isLogin(props)} />;
}
