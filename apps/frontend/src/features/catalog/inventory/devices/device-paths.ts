import { useNavigate } from 'react-router';
export const devicesPath = '/network/devices';
export const devicePath = (uid: string) => `${devicesPath}/${uid}`;

export function useOpenDevice() {
  const navigate = useNavigate();
  return (uid: string) => void navigate(devicePath(uid));
}
