# NOTSAG

```
npm install
npm run dev      # http://localhost:5173
npm run build    # sale a dist/, listo para subir a cualquier hosting estático
```

- **Productos, precios, stock, fecha del drop y checkout:** `src/data.js`
- **Colores del cielo por hora:** `src/hours.js`
- **Estampas:** `public/prints/*.webp` (fondo transparente). Se posicionan en cm desde el cuello en `src/data.js`
- **Remera 3D:** `public/models/tee.bin`, generada desde tu .blend con `tools/build_tee.py`
- **Logo 3D:** `tools/glyphs.py` (contornos) y `tools/build_logo.py`
