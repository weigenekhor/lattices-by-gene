"""Render a paused native hover strip at the desktop's actual tick cadence."""
from hashlib import sha256
from math import ceil

from PIL import Image
from PySide6.QtCore import QPoint, Qt
from PySide6.QtGui import QImage, QRegion
from PySide6.QtWidgets import QWidget
from widgets.home_widget import HOVER_PANEL_TICK_MS


def render_panel_motion(widget, path, appearance):
    frames = []
    previous_phase = widget._phase
    try:
        widget._phase = 0.0
        widget._tick()
        frame_count = ceil(1 / widget._phase)
        widget._phase = 0.0
        for _ in range(frame_count):
            image = QImage(widget.width() * 2, widget.height() * 2, QImage.Format_RGBA8888)
            image.setDevicePixelRatio(2)
            image.fill(Qt.transparent)
            widget.render(image, QPoint(), QRegion(), QWidget.DrawChildren)
            frames.append(Image.frombytes('RGBA', (image.width(), image.height()), bytes(image.bits())))
            widget._tick()
    finally:
        widget._phase = previous_phase

    frames[0].save(path, save_all=True, append_images=frames[1:],
                   duration=HOVER_PANEL_TICK_MS, loop=0, quality=88, method=4)
    data = path.read_bytes()
    with Image.open(path) as movie:
        duration = 0
        if movie.is_animated:
            for frame in range(movie.n_frames):
                movie.seek(frame)
                movie.load()
                duration += movie.info['duration']
            if duration != frame_count * HOVER_PANEL_TICK_MS:
                raise ValueError(f'{path.name} did not retain native playback timing')
        return dict(frames=movie.n_frames, duration_ms=duration, frame_ms=HOVER_PANEL_TICK_MS,
                    native_appearance=appearance, width=movie.width, height=movie.height,
                    bytes=len(data), sha256=sha256(data).hexdigest(), baseline_phase_rmse=None)
