"use client";

import { QueueArt } from "@/ui/art";
import { Button, Empty } from "@/ui/core";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="grid min-h-[60dvh] place-items-center"><Empty art={<QueueArt />} title="Something went wrong" action={<Button variant="primary" onClick={reset}>Try again</Button>}>Nothing you saved is lost. फेरि प्रयास गर्नुहोस्।</Empty></main>;
}
