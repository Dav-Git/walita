import unittest
from unittest.mock import patch

import download_statuses


class ResolveStationsTests(unittest.TestCase):
    def test_looks_up_station_id_not_stopover_id_and_skips_stale_cache_entries(self):
        stopover_id = 1127013331
        station_id = 5269
        statuses = [{
            "trip": {
                "stopovers": [{
                    "id": stopover_id,
                    "station": {
                        "id": station_id,
                        "name": "Kaiserslautern Hbf",
                        "latitude": 49.4369,
                        "longitude": 7.7686,
                    },
                }],
            },
        }]
        cache = {
            stopover_id: {
                "id": stopover_id,
                "latitude": None,
                "longitude": None,
                "identifiers": [],
            },
        }

        with patch(
            "download_statuses.api_get",
            return_value={"data": {
                "id": station_id,
                "name": "Kaiserslautern Hbf",
                "latitude": 49.4369,
                "longitude": 7.7686,
                "identifiers": [],
            }},
        ) as api_get, patch("download_statuses.time.sleep"):
            result = download_statuses.resolve_stations(statuses, "token", cache)

        self.assertIn(station_id, result)
        requested_urls = [call.args[0] for call in api_get.call_args_list]
        self.assertEqual(len(requested_urls), 1)
        self.assertIn(f"/station/{station_id}", requested_urls[0])
        self.assertNotIn(f"/station/{stopover_id}", requested_urls[0])


if __name__ == "__main__":
    unittest.main()
