import Group from "./group";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Group personal={process.env.PERSONAL_AUDIO_ENABLED === "true"} />;
}
