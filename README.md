# NexiLabel

Label designer and batch printer for asset tags.

## Run

```bash
node server.js
```

Open [http://127.0.0.1:8787/](http://127.0.0.1:8787/).

The local database is created automatically as `nexilabel.db`.

## Excel import

1. Open Label Designer and click **Import**.
2. Choose the asset register workbook.
3. Map the reference number to **Unique Asset Tag Number**.
4. Keep these QR fields:
   - Asset Description
   - Unique Asset Tag Number
   - Category Name
   - Location Name
5. Apply the mapping, review the print preview, then print.

Print batches are 100, 200, 300, 400, or 500 labels.
