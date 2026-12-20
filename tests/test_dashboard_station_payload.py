import unittest

from build_dashboard import build_data


class DashboardStationPayloadTests(unittest.TestCase):
    def test_nested_station_fields_populate_trip_endpoints_and_map(self):
        status = {
            "id": 1,
            "createdAt": "2026-12-19T10:00:00Z",
            "checkin": {
                "createdAt": "2026-12-19T10:00:00Z",
                "distance": 10000,
                "duration": 20,
                "lineName": "S1",
                "origin": {
                    "id": 9001,
                    "uuid": "origin",
                    "station": {"id": 11, "name": "Alpha"},
                    "departurePlanned": "2026-12-19T10:00:00Z",
                },
                "destination": {
                    "id": 9003,
                    "uuid": "destination",
                    "station": {"id": 22, "name": "Gamma"},
                    "arrivalPlanned": "2026-12-19T10:20:00Z",
                },
            },
            "trip": {
                "stopovers": [
                    {
                        "id": 9101,
                        "uuid": "origin",
                        "station": {"id": 11, "name": "Alpha"},
                        "latitude": 49.0,
                        "longitude": 8.0,
                    },
                    {
                        "id": 9102,
                        "uuid": "middle",
                        "station": {"id": 15, "name": "Beta"},
                        "latitude": 49.1,
                        "longitude": 8.1,
                    },
                    {
                        "id": 9103,
                        "uuid": "destination",
                        "station": {"id": 22, "name": "Gamma"},
                        "latitude": 49.2,
                        "longitude": 8.2,
                    },
                ],
            },
        }
        stations = {
            "11": {"latitude": 49.0, "longitude": 8.0, "name": "Alpha"},
            "15": {"latitude": 49.1, "longitude": 8.1, "name": "Beta"},
            "22": {"latitude": 49.2, "longitude": 8.2, "name": "Gamma"},
        }

        data = build_data([status], stations)

        self.assertEqual(data["trips"][0]["from"], "Alpha")
        self.assertEqual(data["trips"][0]["to"], "Gamma")
        self.assertIn("11", data["stations"])
        self.assertIn("22", data["stations"])
        self.assertEqual(
            {(edge[0], edge[1]) for edge in data["edges"]},
            {(11, 15), (15, 22)},
        )


if __name__ == "__main__":
    unittest.main()
