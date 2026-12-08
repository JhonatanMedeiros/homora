import type { WeatherConditionCode } from '../../../weather.js';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';

export function ConditionIcon({
  condition,
  isDay,
  className = 'size-5',
}: {
  condition: WeatherConditionCode;
  isDay: boolean | null;
  className?: string;
}) {
  switch (condition) {
    case 'clear':
      return isDay === false ? (
        <Moon aria-hidden="true" className={className} />
      ) : (
        <Sun aria-hidden="true" className={className} />
      );
    case 'partly-cloudy':
      return isDay === false ? (
        <CloudMoon aria-hidden="true" className={className} />
      ) : (
        <CloudSun aria-hidden="true" className={className} />
      );
    case 'cloudy':
      return <Cloud aria-hidden="true" className={className} />;
    case 'fog':
      return <CloudFog aria-hidden="true" className={className} />;
    case 'drizzle':
      return <CloudDrizzle aria-hidden="true" className={className} />;
    case 'rain':
      return <CloudRain aria-hidden="true" className={className} />;
    case 'freezing-rain':
      return <CloudHail aria-hidden="true" className={className} />;
    case 'snow':
      return <CloudSnow aria-hidden="true" className={className} />;
    case 'thunderstorm':
      return <CloudLightning aria-hidden="true" className={className} />;
    default:
      return <Cloud aria-hidden="true" className={className} />;
  }
}
