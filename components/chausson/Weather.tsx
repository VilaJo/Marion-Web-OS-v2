/** Le temps qu'il fait à Genève, dans le bandeau de l'accueil. Rien ne s'affiche hors ligne. */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from 'lucide-react';

const icon = (code: number) => {
    if (code === 0) return Sun;
    if (code <= 2) return CloudSun;
    if (code === 3) return Cloud;
    if (code <= 48) return CloudFog;
    if (code >= 95) return CloudLightning;
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return CloudSnow;
    return CloudRain;
};

export const Weather: React.FC = () => {
    const { data } = useQuery({
        queryKey: ['meteo', 'geneve'],
        queryFn: async (): Promise<{ temp: number; code: number }> => {
            const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=46.2044&longitude=6.1432&current=temperature_2m,weather_code');
            if (!res.ok) throw new Error(`meteo ${res.status}`);
            const { current } = await res.json();
            return { temp: Math.round(current.temperature_2m), code: current.weather_code };
        },
        staleTime: 30 * 60_000,
        refetchInterval: 30 * 60_000,
        retry: 1,
    });
    if (!data) return null;
    const Icon = icon(data.code);
    return <div className="sem-meteo"><Icon size={40} aria-hidden="true" /><span><b>{data.temp}°</b>Genève</span></div>;
};
