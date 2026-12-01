import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function Goodbye() {
  const receipt = (await cookies()).get("fr_receipt")?.value;
  return (
    <>
      <h1>Tschüss!</h1>
      <p>Your account and everything that belonged to it has been deleted. Backups age out within 30 days.</p>
      {receipt && (
        <>
          <p>Your deletion receipt. Save it: we keep only its hash, with no link to you.</p>
          <pre>{JSON.stringify(JSON.parse(receipt), null, 2)}</pre>
        </>
      )}
    </>
  );
}
