import { AuthUser } from "@/types/auth";

interface TelegramStatusProps {
  isTelegram?: boolean;
  loading: boolean;
  user: AuthUser | null;
}

export default function TelegramStatus(_props: TelegramStatusProps) {
  return null;
}
