import { redirect } from 'next/navigation';

export default function LegacyPositionRedirect() {
  redirect('/positions');
}
