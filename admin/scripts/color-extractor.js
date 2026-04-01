import { Vibrant } from 'node-vibrant/node';
import sharp from 'sharp';

/**
 * RGB를 HSL로 변환
 */
export function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const vmax = Math.max(r, g, b), vmin = Math.min(r, g, b);
    let h, s, l = (vmax + vmin) / 2;

    if (vmax === vmin) {
        h = s = 0; // achromatic
    } else {
        const d = vmax - vmin;
        s = l > 0.5 ? d / (2 - vmax - vmin) : d / (vmax + vmin);
        if (vmax === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (vmax === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h /= 6;
    }

    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

/**
 * HSL 값을 바탕으로 색상 테마 분류
 */
export function getThemeFromHsl(h, s, l) {
    // 무채색 필터링
    if (l >= 90) return "White";
    if (l <= 15) return "Black";
    if (s <= 15) return "Gray";

    // 유채색 분류
    if (h >= 0 && h < 15) {
        if (l < 40) return "Brown";
        return "Red";
    }
    if (h >= 15 && h < 45) {
        if (l < 50) return "Brown";
        return "Orange";
    }
    if (h >= 45 && h < 75) {
        if (l < 40) return "Brown";
        return "Yellow";
    }
    if (h >= 75 && h < 165) return "Green";
    if (h >= 165 && h < 195) return "Teal";
    if (h >= 195 && h < 255) return "Blue";
    if (h >= 255 && h < 285) return "Purple";
    if (h >= 285 && h < 345) return "Pink";
    if (h >= 345 && h <= 360) {
        if (l < 40) return "Brown";
        return "Red";
    }

    return "Unknown";
}

/**
 * 이미지에서 색상 팔레트 및 테마 추출
 */
export async function extractColorInfo(imagePath) {
    try {
        const imageBuffer = await sharp(imagePath).jpeg().toBuffer();
        const palette = await Vibrant.from(imageBuffer).getPalette();

        // 팔레트 색상들 추출 (각 속성이 null일 수 있음)
        const colors = {};
        for (const [name, swatch] of Object.entries(palette)) {
            if (swatch) {
                colors[name] = {
                    hex: swatch.hex,
                    rgb: swatch.rgb,
                    population: swatch.population
                };
            }
        }

        // Dominant Color 선정: Vibrant가 최우선, 없으면 population이 가장 높은 것
        let dominantColor = null;
        if (colors.Vibrant) {
            dominantColor = colors.Vibrant;
        } else {
            let maxPop = 0;
            for (const swatch of Object.values(colors)) {
                if (swatch.population > maxPop) {
                    maxPop = swatch.population;
                    dominantColor = swatch;
                }
            }
        }

        if (!dominantColor) {
            return null;
        }

        // HSL 및 테마 산출
        const [h, s, l] = rgbToHsl(...dominantColor.rgb);
        const theme = getThemeFromHsl(h, s, l);

        return {
            theme,
            dominantColor: dominantColor.hex,
            hsl: { h, s, l },
            palette: colors
        };
    } catch (err) {
        console.error(`  ⚠️ 색상 추출 실패 (${imagePath}):`, err.message);
        return null;
    }
}
