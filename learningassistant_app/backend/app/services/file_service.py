import asyncio
import os
import shutil
import uuid
from pathlib import Path, PurePosixPath, PureWindowsPath

from learningassistant_app.backend.app.models.files import FileNode


DEFAULT_FRONTMATTER = """---
tags: []
prerequisites: []
related: []
---

"""


class FileService:
    def __init__(
        self,
        docs_directory: Path | None = None,
        trash_directory: Path | None = None,
    ) -> None:
        configured_directory = os.getenv("LEARNING_ASSISTANT_DOCS_DIR")
        configured_trash_directory = os.getenv("LEARNING_ASSISTANT_TRASH_DIR")
        default_directory = Path(__file__).resolve().parents[3] / "__files__" / "docs"
        if docs_directory is not None:
            selected_directory = docs_directory
        elif configured_directory:
            selected_directory = Path(configured_directory)
        else:
            selected_directory = default_directory
        self.docs_directory = selected_directory.resolve()
        if trash_directory is not None:
            selected_trash_directory = trash_directory
        elif configured_trash_directory:
            selected_trash_directory = Path(configured_trash_directory)
        else:
            selected_trash_directory = self.docs_directory.parent / "trash"
        self.trash_directory = selected_trash_directory.resolve()

    async def list_files(self) -> list[FileNode]:
        return await asyncio.to_thread(self._list_files)

    async def read_markdown(self, path: str) -> tuple[str, str]:
        file_path, canonical_path = await asyncio.to_thread(self._resolve_path, path)
        self._require_markdown(file_path)
        content = await asyncio.to_thread(file_path.read_text, encoding="utf-8")
        return canonical_path, content

    async def save_markdown(self, path: str, content: str) -> str:
        file_path, canonical_path = await asyncio.to_thread(self._resolve_path, path)
        self._require_markdown(file_path)
        if not await asyncio.to_thread(file_path.is_file):
            raise FileNotFoundError(canonical_path)
        await asyncio.to_thread(file_path.write_text, content, encoding="utf-8")
        return canonical_path

    async def create_item(self, path: str, is_folder: bool) -> str:
        target_path, canonical_path = await asyncio.to_thread(self._resolve_path, path)
        await asyncio.to_thread(self.docs_directory.mkdir, parents=True, exist_ok=True)
        if is_folder:
            await asyncio.to_thread(target_path.mkdir, parents=False, exist_ok=False)
        else:
            self._require_markdown(target_path)
            await asyncio.to_thread(self._create_markdown, target_path)
        return canonical_path

    async def rename_item(self, old_path: str, new_path: str) -> str:
        source_path, canonical_source_path = await asyncio.to_thread(
            self._resolve_path, old_path
        )
        target_path, canonical_target_path = await asyncio.to_thread(
            self._resolve_path, new_path
        )
        if not await asyncio.to_thread(source_path.exists):
            raise FileNotFoundError(canonical_source_path)
        if source_path == target_path:
            return canonical_source_path
        if not await asyncio.to_thread(target_path.parent.is_dir):
            raise FileNotFoundError(target_path.parent)
        source_is_directory = await asyncio.to_thread(source_path.is_dir)
        if source_is_directory and source_path in target_path.parents:
            raise ValueError("A folder cannot be renamed into one of its own subfolders.")
        if await asyncio.to_thread(target_path.exists):
            raise FileExistsError(canonical_target_path)
        await asyncio.to_thread(source_path.rename, target_path)
        return canonical_target_path

    async def move_item(self, source: str, destination_folder: str) -> str:
        source_path, canonical_source_path = await asyncio.to_thread(
            self._resolve_path, source
        )
        normalized_destination = destination_folder.replace("\\", "/")
        if normalized_destination in ("", ".", "docs", "docs/"):
            destination_path = self.docs_directory
            canonical_destination_path = ""
        else:
            destination_path, canonical_destination_path = await asyncio.to_thread(
                self._resolve_path, destination_folder
            )
        if not await asyncio.to_thread(source_path.exists):
            raise FileNotFoundError(canonical_source_path)
        if not await asyncio.to_thread(destination_path.is_dir):
            raise FileNotFoundError(canonical_destination_path)
        source_is_directory = await asyncio.to_thread(source_path.is_dir)
        if source_is_directory and (
            destination_path == source_path or source_path in destination_path.parents
        ):
            raise ValueError("A folder cannot be moved into itself or one of its subfolders.")
        if destination_path == source_path.parent:
            return canonical_source_path

        target_path = destination_path / source_path.name
        resolved_target_path = await asyncio.to_thread(target_path.resolve)
        try:
            resolved_target_path.relative_to(self.docs_directory)
        except ValueError as error:
            raise ValueError("Document paths must remain inside the docs directory.") from error
        if await asyncio.to_thread(target_path.exists):
            raise FileExistsError(target_path.name)
        await asyncio.to_thread(source_path.rename, target_path)
        return PurePosixPath(canonical_destination_path, source_path.name).as_posix()

    async def delete_item(self, path: str) -> str:
        source_path, canonical_path = await asyncio.to_thread(self._resolve_path, path)
        if not await asyncio.to_thread(source_path.exists):
            raise FileNotFoundError(canonical_path)

        target_path = self.trash_directory.joinpath(*PurePosixPath(canonical_path).parts)
        await asyncio.to_thread(target_path.parent.mkdir, parents=True, exist_ok=True)
        if await asyncio.to_thread(target_path.exists):
            suffix = target_path.suffix
            unique_name = f"{target_path.stem}.deleted-{uuid.uuid4().hex}{suffix}"
            target_path = target_path.with_name(unique_name)
        await asyncio.to_thread(shutil.move, str(source_path), str(target_path))
        return canonical_path

    def _list_files(self) -> list[FileNode]:
        self.docs_directory.mkdir(parents=True, exist_ok=True)
        return self._build_tree(self.docs_directory, "")

    def _build_tree(self, directory: Path, relative_path: str) -> list[FileNode]:
        entries = [entry for entry in directory.iterdir() if not entry.is_symlink()]
        entries.sort(key=lambda entry: (not entry.is_dir(), entry.name.casefold()))
        nodes: list[FileNode] = []
        for entry in entries:
            canonical_path = f"{relative_path}/{entry.name}".lstrip("/")
            is_folder = entry.is_dir()
            nodes.append(
                FileNode(
                    name=entry.name,
                    canonical_path=canonical_path,
                    is_folder=is_folder,
                    children=self._build_tree(entry, canonical_path) if is_folder else [],
                )
            )
        return nodes

    def _resolve_path(self, path: str) -> tuple[Path, str]:
        normalized_path = path.replace("\\", "/")
        windows_path = PureWindowsPath(path)
        if (
            not normalized_path.strip()
            or PurePosixPath(normalized_path).is_absolute()
            or windows_path.is_absolute()
            or windows_path.drive
        ):
            raise ValueError("A relative document path is required.")

        parts = [part for part in normalized_path.split("/") if part not in ("", ".")]
        if any(part == ".." for part in parts):
            raise ValueError("Document paths cannot traverse outside the docs directory.")
        if parts and parts[0] == "docs":
            parts = parts[1:]
        if not parts:
            raise ValueError("A document path is required.")

        canonical_path = PurePosixPath(*parts).as_posix()
        unresolved_path = self.docs_directory
        for part in parts:
            unresolved_path = unresolved_path / part
            if unresolved_path.is_symlink():
                raise ValueError("Symbolic links are not supported in the document workspace.")
        file_path = unresolved_path.resolve()
        try:
            file_path.relative_to(self.docs_directory)
        except ValueError as error:
            raise ValueError("Document paths must remain inside the docs directory.") from error
        return file_path, canonical_path

    @staticmethod
    def _require_markdown(file_path: Path) -> None:
        if file_path.suffix.lower() != ".md":
            raise ValueError("Only Markdown files can be opened or saved.")

    @staticmethod
    def _create_markdown(file_path: Path) -> None:
        with file_path.open("x", encoding="utf-8") as markdown_file:
            markdown_file.write(DEFAULT_FRONTMATTER)
