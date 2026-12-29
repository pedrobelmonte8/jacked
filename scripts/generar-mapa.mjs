import fs from 'node:fs';
import path from 'node:path';

const imagesDir = path.resolve('assets/exercises');
const outFile = path.resolve('src/data/exerciseImages.ts');

const files = fs
    .readdirSync(imagesDir)
    .filter((f) => f.endsWith('.webp'))
    .sort();

const lines = [
    '// Archivo autogenerado. No editar a mano.',
    'import type { ImageSourcePropType } from "react-native";',
    '',
    'export const exerciseImages: Record<string, ImageSourcePropType> = {',
    ...files.map(
        (file) => `  "${file}": require("../../assets/exercises/${file}"),`
    ),
    '};',
    '',
];

fs.writeFileSync(outFile, lines.join('\n'), 'utf8');
console.log(`Generado ${outFile} con ${files.length} imágenes.`);
