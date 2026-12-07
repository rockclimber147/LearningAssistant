from pydantic import BaseModel, Field


class FileNode(BaseModel):
    name: str
    canonical_path: str
    is_folder: bool
    children: list["FileNode"] = Field(default_factory=list)


class FileContent(BaseModel):
    path: str
    content: str


class FileContentUpdate(BaseModel):
    path: str
    content: str


class FileCreate(BaseModel):
    path: str
    is_folder: bool = False


class FileRename(BaseModel):
    old_path: str
    new_path: str


class FileMove(BaseModel):
    source_path: str
    destination_folder_path: str = ""


class FileOperationResult(BaseModel):
    path: str
    message: str
