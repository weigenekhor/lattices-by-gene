export function heroPreviews(app, theme) {
 const loading=app.images.find(capture=>capture.base===app.heroPreview&&capture.theme===theme);
 if(!loading)return [];
 const workflow=app.images.find(capture=>capture.gallery!==false&&capture.theme===loading.theme&&capture!==loading);
 return workflow?[workflow,loading]:[];
}
