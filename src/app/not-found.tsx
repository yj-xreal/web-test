import { get404Sticker } from '@/services/cms';
import NotFoundClient from '@/components/notfound/NotFoundClient';

export default async function NotFound() {
  const stickerCms = await get404Sticker();
  return <NotFoundClient stickerCms={stickerCms} />;
}
