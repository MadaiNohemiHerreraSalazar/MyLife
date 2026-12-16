import { Window } from "../components/ui/Window";

export default function ComingSoon({ name }: { name: string }) {
  return (
    <Window title={name}>
      <p className="text-sm text-cocoa-300">This module is next on the list.</p>
    </Window>
  );
}
