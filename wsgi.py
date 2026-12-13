# -*- coding: utf-8 -*-
"""生产 WSGI 入口：gunicorn -w 2 -b 0.0.0.0:8000 wsgi:app"""
from app import app  # noqa: F401
