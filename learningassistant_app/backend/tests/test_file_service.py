import asyncio
import tempfile
import unittest
from pathlib import Path

from learningassistant_app.backend.app.services.file_service import DEFAULT_FRONTMATTER, FileService


class FileServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.docs_directory = Path(self.temporary_directory.name) / "docs"
        self.trash_directory = Path(self.temporary_directory.name) / "trash"
        self.service = FileService(self.docs_directory, self.trash_directory)

    def test_create_and_save_markdown_preserves_content(self) -> None:
        asyncio.run(self.service.create_item("notes", True))
        created_path = asyncio.run(self.service.create_item("docs/notes/first.md", False))
        self.assertEqual(created_path, "notes/first.md")
        self.assertEqual((self.docs_directory / created_path).read_text(encoding="utf-8"), DEFAULT_FRONTMATTER)

        updated_content = f"{DEFAULT_FRONTMATTER}# Updated note\n"
        asyncio.run(self.service.save_markdown(created_path, updated_content))
        saved_path, content = asyncio.run(self.service.read_markdown(created_path))

        self.assertEqual(saved_path, created_path)
        self.assertEqual(content, updated_content)

    def test_tree_contains_nested_folders_and_markdown_files(self) -> None:
        asyncio.run(self.service.create_item("notes", True))
        asyncio.run(self.service.create_item("notes/nested", True))
        asyncio.run(self.service.create_item("notes/nested/first.md", False))

        tree = asyncio.run(self.service.list_files())

        self.assertEqual(tree[0].canonical_path, "notes")
        self.assertEqual(tree[0].children[0].canonical_path, "notes/nested")
        self.assertEqual(tree[0].children[0].children[0].canonical_path, "notes/nested/first.md")

    def test_rejects_traversal_and_non_markdown_paths(self) -> None:
        with self.assertRaises(ValueError):
            asyncio.run(self.service.create_item("../outside.md", False))
        with self.assertRaises(ValueError):
            asyncio.run(self.service.read_markdown("notes/image.png"))

    def test_renames_and_moves_nested_items(self) -> None:
        asyncio.run(self.service.create_item("notes", True))
        asyncio.run(self.service.create_item("archive", True))
        asyncio.run(self.service.create_item("notes/nested", True))
        asyncio.run(self.service.create_item("notes/nested/first.md", False))

        renamed_path = asyncio.run(
            self.service.rename_item("notes/nested", "notes/renamed")
        )
        moved_path = asyncio.run(
            self.service.move_item(renamed_path, "archive")
        )

        self.assertEqual(moved_path, "archive/renamed")
        self.assertTrue((self.docs_directory / "archive/renamed/first.md").is_file())
        self.assertFalse((self.docs_directory / "notes/renamed").exists())

    def test_rejects_moving_folder_into_itself(self) -> None:
        asyncio.run(self.service.create_item("notes", True))
        asyncio.run(self.service.create_item("notes/nested", True))

        with self.assertRaises(ValueError):
            asyncio.run(self.service.move_item("notes", "notes/nested"))

    def test_soft_delete_moves_nested_content_to_trash(self) -> None:
        asyncio.run(self.service.create_item("notes", True))
        asyncio.run(self.service.create_item("notes/nested", True))
        asyncio.run(self.service.create_item("notes/nested/first.md", False))

        deleted_path = asyncio.run(self.service.delete_item("notes"))

        self.assertEqual(deleted_path, "notes")
        self.assertFalse((self.docs_directory / "notes").exists())
        self.assertEqual(
            (self.trash_directory / "notes/nested/first.md").read_text(
                encoding="utf-8"
            ),
            DEFAULT_FRONTMATTER,
        )
