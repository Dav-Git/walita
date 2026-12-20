import unittest

import download_statuses
from build_dashboard import build_data, cover_directed_paths, traveled_stopovers


class CoupledVehicleTests(unittest.TestCase):
    def test_pairs_series_and_vehicle_numbers_by_position(self):
        status = {
            "id": 1,
            "createdAt": "2026-01-01T10:00:00Z",
            "checkin": {
                "origin": {"id": 1, "name": "Start"},
                "destination": {"id": 2, "name": "Ziel"},
                "distance": 10000,
                "duration": 600,
                "category": "train",
                "lineName": "RE1",
                "operator": {"name": "Test"},
            },
            "tags": [
                {"key": "trwl:locomotive_class", "value": "GT8-70D+GT6-70D"},
                {"key": "trwl:vehicle_number", "value": "310+253"},
            ],
        }

        data = build_data(
            [status],
            {
                "1": {"name": "Start", "latitude": 51.0, "longitude": 7.0},
                "2": {"name": "Ziel", "latitude": 52.0, "longitude": 8.0},
            },
        )

        self.assertEqual(
            {row["key"]: row["locClass"] for row in data["stats"]["byVehicle"]},
            {"310": "GT8-70D", "253": "GT6-70D"},
        )
        self.assertEqual(
            {row["key"]: row["uniqueVehicles"] for row in data["stats"]["byLocClass"]},
            {"GT8-70D": 1, "GT6-70D": 1},
        )
        self.assertEqual(
            {(row["locClass"], row["vehicleNumber"]) for row in data["vehicles"]},
            {("GT8-70D", "310"), ("GT6-70D", "253")},
        )
        self.assertEqual(
            {variant[1] for variant in data["variants"]},
            {"GT8-70D", "GT6-70D"},
        )
        self.assertEqual(len(data["lineRides"]), 1)


class CoverDirectedPathsTests(unittest.TestCase):
    def test_covers_dense_cyclic_graph_without_exhaustive_path_search(self):
        nodes = range(12)
        edge_counts = {
            (a, b): 1 for a in nodes for b in nodes if a != b
        }

        routes = cover_directed_paths(edge_counts, str)
        covered = []
        for route in routes:
            ids = route["ids"]
            covered.extend(zip(ids, ids[1:]))
            if route["loop"] and ids[-1] != ids[0]:
                covered.append((ids[-1], ids[0]))

        self.assertCountEqual(covered, edge_counts)


class TraveledStopoversTests(unittest.TestCase):
    def test_uses_checkin_uuids_to_slice_repeated_stations(self):
        stops = [
            {"id": 101, "uuid": "first", "station": {"id": 1}},
            {"id": 102, "uuid": "board", "station": {"id": 2}},
            {"id": 103, "uuid": "board-again", "station": {"id": 1}},
            {"id": 104, "uuid": "alight", "station": {"id": 2}},
            {"id": 105, "uuid": "last", "station": {"id": 3}},
        ]
        status = {
            "checkin": {
                "origin": {"uuid": "board-again", "station": {"id": 1}},
                "destination": {"uuid": "alight", "station": {"id": 2}},
            },
            "trip": {"stopovers": stops},
        }

        result = traveled_stopovers(status)

        self.assertEqual([s["uuid"] for s in result], ["board-again", "alight"])
        self.assertEqual(download_statuses.traveled_stopovers(status), result)

    def test_falls_back_to_nested_station_ids(self):
        stops = [
            {"id": 101, "station": {"id": 1}},
            {"id": 102, "station": {"id": 2}},
            {"id": 103, "station": {"id": 3}},
            {"id": 104, "station": {"id": 4}},
        ]
        status = {
            "checkin": {
                "origin": {"id": 901, "station": {"id": 2}},
                "destination": {"id": 904, "station": {"id": 3}},
            },
            "trip": {"stopovers": stops},
        }

        result = traveled_stopovers(status)

        self.assertEqual([s["station"]["id"] for s in result], [2, 3])


if __name__ == "__main__":
    unittest.main()
