import Family from "./family";
export const dynamic = "force-dynamic";
export default function Home() {
  return <Family personal={process.env.PERSONAL_AUDIO_ENABLED === "true"} />;
}
