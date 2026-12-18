"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Feed } from "@/components/Feed";
import { usePair } from "@/lib/prefs";

export default function FeedPage() {
  const router = useRouter();
  const pair = usePair();

  useEffect(() => {
    if (pair === null) router.replace("/");
  }, [pair, router]);

  if (!pair) return <div className="h-dvh bg-black" />;
  // Remount the feed when the language pair changes.
  return <Feed key={`${pair.native}-${pair.target}`} pair={pair} />;
}
