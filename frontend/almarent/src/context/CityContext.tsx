import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_CITY, getCity, isSupportedCity } from '../constants/cities';
import type { City } from '../constants/cities';

interface CityContextValue {
  city: City;
  cityName: string;
  setCity: (name: string) => void;
}

const CityContext = createContext<CityContextValue | null>(null);

const STORAGE_KEY = 'almarent.city';

const readStoredCity = (): string => {
  if (typeof window === 'undefined') return DEFAULT_CITY;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved && isSupportedCity(saved) ? saved : DEFAULT_CITY;
};

export const CityProvider = ({ children }: { children: ReactNode }) => {
  const [cityName, setCityName] = useState<string>(readStoredCity);

  const value = useMemo<CityContextValue>(() => {
    const city = getCity(cityName);
    return {
      city,
      cityName: city.name,
      setCity: (name: string) => {
        if (!isSupportedCity(name)) return;
        setCityName(name);
        window.localStorage.setItem(STORAGE_KEY, name);
      },
    };
  }, [cityName]);

  return <CityContext.Provider value={value}>{children}</CityContext.Provider>;
};

export const useCity = (): CityContextValue => {
  const context = useContext(CityContext);
  if (!context) throw new Error('useCity должен использоваться внутри CityProvider');
  return context;
};
