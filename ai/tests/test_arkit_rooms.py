"""Проверка подготовки выборки комнат без сети и без сканов."""

import numpy as np
import pytest

pytest.importorskip("PIL")

from datasets.arkit_rooms import CROP_SIZE, INPUT_SIZE, letterbox_depth, normalized_relative_depth


def test_letterbox_depth_keeps_inverse_depth_and_zero_padding():
    depth = np.full((192, 256), 2000.0, dtype=np.float32)
    depth[:, :128] = 1000.0
    result = letterbox_depth(depth)
    assert result.shape == (INPUT_SIZE, INPUT_SIZE)
    assert result[0, 0] == 0.0
    center = result[INPUT_SIZE // 2]
    assert float(center[: INPUT_SIZE // 2].mean()) > float(center[INPUT_SIZE // 2 :].mean())


def test_relative_depth_is_normalized_and_in_range():
    depth = np.full((192, 256), 2000.0, dtype=np.float32)
    depth[:, :128] = 1000.0
    result = normalized_relative_depth(depth)
    assert result.shape == (CROP_SIZE, CROP_SIZE)
    assert np.isfinite(result).all()
    assert result.min() >= 0.0 and result.max() <= 1.0
    assert float(result[:, : CROP_SIZE // 2].mean()) > float(result[:, CROP_SIZE // 2 :].mean())
