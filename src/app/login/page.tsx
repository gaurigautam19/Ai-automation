import { redirect } from "next/navigation";
import { headers } from "next/headers";
import OwnerLoginForm from "./OwnerLoginForm";

export default async function LoginPage() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");

  if (
    process.env.NODE_ENV === "development" &&
    process.env.LOCAL_AUTH_BYPASS === "true" &&
    host === "127.0.0.1:3000"
  ) {
    redirect("/");
  }

  return <OwnerLoginForm />;
}
