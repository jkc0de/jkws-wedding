import { FlagLink } from "./flag-link";
import { Button } from "@/components/ui/button";
import { Section } from "./section";

export function RsvpCta() {
  return (
    <Section
      id="rsvp"
      eyebrow="Be our guest"
      title="Will you join us?"
      intro="We would be honoured to have you with us."
      className="bg-white"
    >
      <div className="flex justify-center">
        <Button asChild className="h-12 rounded-full px-10 text-base">
          <FlagLink href="/rsvp">RSVP now</FlagLink>
        </Button>
      </div>
    </Section>
  );
}
