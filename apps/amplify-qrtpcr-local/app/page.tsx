import Workbench from "./workbench";
import { getLocalUser } from "./local-user";
export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await getLocalUser();
  if (!user) return <main>请使用项目提供的启动脚本打开本地实验工作台。</main>;
  return <Workbench name={user.displayName} />;
}
