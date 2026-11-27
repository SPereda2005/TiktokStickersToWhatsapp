"use client";

import { useEffect, useState } from "react";
import { DeviceType } from "@/types/sticker";

export interface UseDeviceDetectReturn {
  device: DeviceType;
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isDesktop: boolean;
  isHydrated: boolean;
}

export function useDeviceDetect(): UseDeviceDetectReturn {
  const [device, setDevice] = useState<DeviceType>("desktop");
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    const isIOSDevice =
      /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    if (isIOSDevice) {
      setDevice("mobile-ios");
    } else if (/Android/i.test(ua)) {
      setDevice("mobile-android");
    } else {
      setDevice("desktop");
    }

    setIsHydrated(true);
  }, []);

  const isIOS = device === "mobile-ios";
  const isAndroid = device === "mobile-android";
  const isMobile = isIOS || isAndroid;
  const isDesktop = device === "desktop";

  return {
    device,
    isMobile,
    isIOS,
    isAndroid,
    isDesktop,
    isHydrated,
  };
}
