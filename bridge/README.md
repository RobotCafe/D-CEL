# D-CEL printer bridge

A small program for an always-on computer at the space (a Raspberry Pi is plenty). Every few seconds it reads
each printer's status from Moonraker and each printer's Shelly plug, and every 30 seconds (or straight away when a
printer changes state) it posts a signed report to the site. It only makes outbound HTTPS calls, so nothing on the
school network is opened to the internet, and it holds no Firebase keys. It never starts, stops or sends prints.

The site keeps working without it: operators mark jobs started and done by hand, and times are estimates.

## What it reports

- Printer state (idle, printing, paused, finished, stopped, error), progress, time left, file name, temperatures.
- From Moonraker's job history: filament used by the last print, in millimetres. The site turns this into grams
  using the material's density and diameter, uses it for stock, and keeps the operator's figure beside it.
- From the Shelly plug: watts now and total kWh. The site records the reading when a job starts and works out the
  kWh for the job when it is marked done.

## Before you start (with the school's IT admin)

1. A wired network connection for the bridge, and fixed addresses for the bridge, both printers and both plugs.
2. Confirm the devices can reach each other (some networks isolate devices).
3. From a computer on that network, open `http://<printer address>:7125/printer/objects/query?print_stats` in a
   browser. It should show the print state. If not, Moonraker may be off or on another port: check the printer's
   network settings. **Confirm this on the actual K2 printers**; the K2 runs Creality's build of Klipper.
4. Open `http://<plug address>/rpc/Switch.GetStatus?id=0`. It should show `apower` and `aenergy`.

## Install (Raspberry Pi OS or any Linux with systemd)

```sh
sudo apt install -y nodejs            # Node 18 or newer: check with node --version
sudo useradd --system --no-create-home dcel
sudo mkdir -p /opt/dcel-bridge
sudo cp dcel-bridge.mjs config.example.json /opt/dcel-bridge/
sudo cp /opt/dcel-bridge/config.example.json /opt/dcel-bridge/config.json
sudo nano /opt/dcel-bridge/config.json   # printer ids from Admin → Printer status, and the addresses
echo 'BRIDGE_SECRET=<the value from Vercel>' | sudo tee /etc/dcel-bridge.env
sudo chmod 600 /etc/dcel-bridge.env
sudo cp dcel-bridge.service /etc/systemd/system/
sudo systemctl enable --now dcel-bridge
journalctl -u dcel-bridge -f          # watch it run
```

Admin → Printer status should show the bridge as online within a minute.

## Settings in config.json

| Setting | Meaning |
| --- | --- |
| `site` | The site's address |
| `bridgeId` | A name for this bridge (letters, numbers, `-` or `_`) |
| `pollSeconds` | How often to read the printers (default 5) |
| `sendSeconds` | How often to report when nothing changes (default 30) |
| `printers[].printerId` | The printer's id from Admin → Printer status |
| `printers[].moonraker` | Printer address and Moonraker port, e.g. `192.168.1.50:7125` |
| `printers[].shellyPlug` | Plug address, or `null` if there is no plug yet |
| `printers[].chamberObject` | Klipper object for the chamber temperature, e.g. `temperature_sensor chamber_temp`, or `null` |

## If it stops

- `systemctl status dcel-bridge` and `journalctl -u dcel-bridge -n 50` show what happened. The service restarts
  itself after a failure or power cut.
- "Site answered 401": the secret differs from the one in Vercel, or the computer's clock is wrong (it must be
  within five minutes). Check `timedatectl`.
- "Printer not reachable": the printer is off, or its address changed.

## Replacing the bridge computer

Set a new `BRIDGE_SECRET` in Vercel, redeploy, and put the new value in `/etc/dcel-bridge.env` on the new computer.
The old secret then stops working.
