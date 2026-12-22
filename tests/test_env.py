"""Checks that the environment matches the notebook (Python and library versions, dataset)."""

import sys

import numpy as np
import pandas as pd
import pytest
import scipy
import sklearn

from ml import config


def test_python_version() -> None:
    """Python must be 3.13, like the Colab run."""
    assert sys.version_info[:2] == config.PYTHON_VERSION


def test_library_versions() -> None:
    """The four ML libraries must match the pinned versions exactly."""
    assert sklearn.__version__ == config.SKLEARN_VERSION
    assert pd.__version__ == config.PANDAS_VERSION
    assert np.__version__ == config.NUMPY_VERSION
    assert scipy.__version__ == config.SCIPY_VERSION


@pytest.mark.data
@pytest.mark.skipif(not config.DATA_CSV.exists(), reason="dataset CSV not in data/")
def test_raw_csv_shape() -> None:
    """The raw CSV, read as in the notebook, has 1,048,575 rows x 26 columns."""
    raw = pd.read_csv(config.DATA_CSV, low_memory=False)
    assert raw.shape == (1_048_575, 26)
