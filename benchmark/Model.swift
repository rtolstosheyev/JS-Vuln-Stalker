import Foundation
import FoundationModels

@main struct Model {
    static func main() async throws {
        let prompt = try String(contentsOfFile: "prompts/inventory.txt", encoding: .utf8)
        let code = String(decoding: FileHandle.standardInput.readDataToEndOfFile(), as: UTF8.self)
        let session = LanguageModelSession(instructions: prompt)
        do {
            let response = try await session.respond(to: code,
                options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 512))
            print(response.content)
        } catch {
            FileHandle.standardError.write(Data(String(describing: error).utf8))
            exit(1)
        }
    }
}
