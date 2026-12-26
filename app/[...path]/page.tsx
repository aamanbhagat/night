import { Desk } from "../desk";

export default async function DeskPathPage({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return <Desk path={`/${path.join("/")}`} />;
}
