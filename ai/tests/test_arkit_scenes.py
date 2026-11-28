"""Чистые функции подготовки ARKitScenes: без сети и без Pillow."""

import numpy as np

from datasets.arkit_scenes import (
    box_corners,
    pose_from_traj_line,
    project_corners,
    real_dimensions_mm,
    rodrigues,
    split_for,
)


def test_rodrigues_identity_and_quarter_turn():
    assert np.allclose(rodrigues([0, 0, 0]), np.eye(3))
    turned = rodrigues([0, 0, np.pi / 2])
    assert np.allclose(turned @ np.array([1, 0, 0]), np.array([0, 1, 0]), atol=1e-9)


def test_traj_line_gives_camera_to_world_pose():
    timestamp, pose = pose_from_traj_line("12.500 0 0 0 1 2 3")
    assert timestamp == "12.500"
    assert np.allclose(pose[:3, :3], np.eye(3))
    assert np.allclose(pose[:3, 3], np.array([-1, -2, -3]))


def test_box_corners_keep_real_extents():
    corners = box_corners(
        {
            "axesLengths": [2.0, 4.0, 6.0],
            "centroid": [1.0, 2.0, 3.0],
            "normalizedAxes": np.eye(3).reshape(-1).tolist(),
        }
    )
    assert corners.shape == (8, 3)
    assert np.allclose(corners[:, 0].min(), 0.0)
    assert np.allclose(corners[:, 0].max(), 2.0)
    assert np.allclose(corners[:, 2].min(), 0.0)
    assert np.allclose(corners[:, 2].max(), 6.0)


def test_projection_and_behind_camera_filter():
    pose = np.eye(4)
    intrinsics = np.array([[100.0, 0, 50], [0, 100, 50], [0, 0, 1]])
    corners = np.array([[-1, -2, 10], [1, 2, 10], [0, 0, -1]])
    projected = project_corners(corners, pose, intrinsics)
    assert np.allclose(projected[0], [40, 30])
    assert np.allclose(projected[1], [60, 70])
    assert np.isnan(projected[2]).all()


def test_real_dimensions_are_millimeters_and_z_is_height():
    assert real_dimensions_mm({"axesLengths": [0.8, 1.2, 0.75]}) == (1200, 800, 750)


def test_split_is_deterministic_and_groups_differ():
    assert split_for("382143") == split_for("382143")
    values = {split_for(str(index)) for index in range(20)}
    assert values == {"train", "val"}
