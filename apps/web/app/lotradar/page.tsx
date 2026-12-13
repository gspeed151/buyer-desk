import { redirect } from "next/navigation";

export const metadata = { title: "LotRadar" };
export default function LotRadarIndex() { redirect("/lotradar/uploads"); }
