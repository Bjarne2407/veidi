import type { Metadata } from "next";

import { returnPath } from "./return-path";
import { SaveEntry } from "./save-entry";

interface SavePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function isLogin({ searchParams }: SavePageProps) {
  return (await searchParams).mode === "login";
}

export async function generateMetadata(props: SavePageProps): Promise<Metadata> {
  return { title: (await isLogin(props)) ? "Log in" : "Save your progress" };
}

// The phrase count in the sub-line is read on the client, from the guest's replayed progress.
export default async function SavePage(props: SavePageProps) {
  const params = await props.searchParams;
  return <SaveEntry login={params.mode === "login"} returnTo={returnPath(params.next)} />;
}
